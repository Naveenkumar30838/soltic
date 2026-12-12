import { useState, useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import axios from 'axios'
import { useNavigate, useParams } from "react-router-dom";
import './Chat.css'

axios.defaults.withCredentials = true;

export default function Chat() {
  const navigate = useNavigate();
  const BASE_URL = import.meta.env.VITE_BASE_URL;
  const { chatId: urlChatId } = useParams();

  const [response, setresponse] = useState([])
  const [message, setmessage] = useState("")
  const [chatId, setChatId] = useState(urlChatId);
  const responseRef = useRef(null)

  const [username, setUsername] = useState(null);
  const [upcomingTrips, setUpcomingTrips] = useState([]);
  const [pastTrips, setPastTrips] = useState([]);
  const [chats, setChats] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 900);
  const [tripLimit, setTripLimit] = useState(3);
  const [chatLimit, setChatLimit] = useState(10);
  const unsavedChats = useRef(new Set());

  const getTodayDate = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const loadSidebarHistory = async (user) => {
    try {
      const t = await axios.get(`${BASE_URL}/profile/${user}/trips`);
      const c = await axios.get(`${BASE_URL}/chats/${user}`);

      if (t.data?.status === "not_logged_in" || c.data?.status === "not_logged_in") {
        return navigate("/login", { replace: true });
      }

      setUpcomingTrips(t.data?.upcoming || []);
      setPastTrips(t.data?.past || []);
      const sortedChats = [...(c.data?.chats || [])].sort((a, b) =>
        (b.updatedAt || "").localeCompare(a.updatedAt || "")
      );
      setChats(sortedChats);
    } catch (err) {
      console.error("Failed to load sidebar history", err);
    }
  };

  // AUTH CHECK + GET USERNAME
  useEffect(() => {
    let isCancelled = false;

    const verifySession = async () => {
      try {
        const res = await axios.get(`${BASE_URL}/auth/`);
        if (isCancelled) return;

        if (!res.data || res.data.authenticated !== true) {
          console.log("Navigate to login from chat.jsx");
          // return <h1>Not Found</h1>;
          navigate("/login", { replace: true });
          return;
        }
        setUsername(res.data.username);    // save username for profile use
        await loadSidebarHistory(res.data.username);
      } catch (err) {
        if (!isCancelled) {
          navigate("/login", { replace: true });
        }
      }
    };

    verifySession();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!username || !urlChatId) return;
    let isCancelled = false;

    if (unsavedChats.current.has(urlChatId)) {
      setChatId(urlChatId);
      setresponse([]);
      return;
    }

    const getChatHistory = async () => {
      setChatId(urlChatId);
      setresponse([]);
      try {
        const res = await axios.get(`${BASE_URL}/c/${urlChatId}`, {
          withCredentials: true
        });
        if (isCancelled) return;

        if (res.data && res.data.status === "not_logged_in") {
          return navigate("/login", { replace: true });
        }

        if (res.data && res.data.status == "chat_not_found") {
          //create new chat , with own chatId
          console.log("Chat Not Found");
          const res2 = await axios.post(`${BASE_URL}/chat/create`);
          if (isCancelled) return;

          if (res2.data && res2.data.status === "chat_created" && res2.data.chatId) {
            const newId = res2.data.chatId;
            unsavedChats.current.add(newId);
            setChatId(newId);
            navigate(`/chat/${newId}`, { replace: true });
          } else {
            return navigate("/login", { replace: true });
          }
          return;
        }

        if (res.data && res.data.chat) {
          setresponse(res.data.chat);
        }

      } catch (err) {
        console.error("Failed to load chat history", err);
      }
    };

    getChatHistory();

    return () => {
      isCancelled = true;
    };
  }, [urlChatId, username]);

  const getresponse = async (userMessage) => {
    setresponse(prev => [...prev, { message: userMessage, response: "" }]);
    try {
      const res = await axios.post(`${BASE_URL}/c/${chatId}`, { message: userMessage });

      unsavedChats.current.delete(chatId);
      setChats(prev => {
        const existingChat = prev.find((ch) => ch.id === chatId);
        const updatedChat = existingChat
          ? { ...existingChat, updatedAt: getTodayDate() }
          : { id: chatId, updatedAt: getTodayDate() };

        return [updatedChat, ...prev.filter((ch) => ch.id !== chatId)];
      });

      setresponse(prev => {
        const newResponses = [...prev];
        newResponses[newResponses.length - 1] = {
          message: userMessage,
          response: res.data.response
        };
        return newResponses;
      });
    } catch (error) {
      setresponse(prev => {
        const newResponses = [...prev];
        newResponses[newResponses.length - 1] = {
          message: userMessage,
          response: "Sorry, something went wrong."
        };
        return newResponses;
      });
    }
  };

  //  PROFILE BUTTON HANDLER
  const openProfile = async () => {
    if (!username) return;
    try {
      navigate(`/profile/${username}`);
    } catch (err) {
      console.error("Profile fetch error", err);
    }
  };

  // LOGOUT
  const handleLogout = async () => {
    try {
      await axios.post(`${BASE_URL}/logout`);
      navigate("/login");
    } catch (err) {
      console.log("Logout failed", err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    const userMessage = message.trim();
    setmessage("");
    await getresponse(userMessage);
  };

  const startNewChat = async () => {
    try {
      const res = await axios.post(`${BASE_URL}/chat/create`, {}, { withCredentials: true });
      if (res.data && res.data.status === "chat_created" && res.data.chatId) {
        const newId = res.data.chatId;
        unsavedChats.current.add(newId);
        setChatId(newId);
        setresponse([]);
        if (window.innerWidth <= 900) {
          setSidebarOpen(false);
        }
        navigate(`/chat/${newId}`);
      } else if (res.data && res.data.status === "not_logged_in") {
        navigate("/login");
      }
    } catch (err) {
      console.error("Failed to create new chat", err);
    }
  };

  const handleOpenChat = (id) => {
    if (window.innerWidth <= 900) {
      setSidebarOpen(false);
    }
    navigate(`/chat/${id}`);
  };

  const handleOpenTrip = (tripId) => {
    if (window.innerWidth <= 900) {
      setSidebarOpen(false);
    }
    navigate(`/trip/${tripId}`);
  };

  const handleDeleteChat = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this chat?")) return;

    try {
      await axios.delete(`${BASE_URL}/c/${id}`, { withCredentials: true });
      const updatedChats = chats.filter((ch) => ch.id !== id);
      setChats(updatedChats);

      if (id === chatId) {
        if (updatedChats.length > 0) {
          navigate(`/chat/${updatedChats[0].id}`, { replace: true });
        } else {
          await startNewChat();
        }
      }
    } catch (err) {
      console.error("Chat delete error:", err);
      alert("Failed to delete chat.");
    }
  };

  useEffect(() => {
    if (responseRef.current) {
      responseRef.current.scrollTop = responseRef.current.scrollHeight;
    }
  }, [response]);

  const allTrips = [
    ...upcomingTrips.map((trip) => ({ ...trip, type: "Upcoming" })),
    ...pastTrips.map((trip) => ({ ...trip, type: "Past" })),
  ];
  const visibleTrips = allTrips.slice(0, tripLimit);
  const visibleChats = chats.slice(0, chatLimit);

  return (
    <div className="chat-container">
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`chat-sidebar ${sidebarOpen ? "open" : "closed"}`}>
        <div className="sidebar-inner">
          <div className="sidebar-top">
            <button onClick={startNewChat} className="sidebar-new-chat-btn">
              + New Chat
            </button>
            <button
              className="sidebar-close-btn"
              onClick={() => setSidebarOpen(false)}
              title="Close Sidebar"
            >
              ✕
            </button>
          </div>

          <div className="sidebar-content">
            <div className="sidebar-section">
              <div className="sidebar-section-header">
                <p className="sidebar-section-title">Trip History</p>
                {allTrips.length > 0 && (
                  <span className="sidebar-count">{allTrips.length}</span>
                )}
              </div>

              {allTrips.length === 0 ? (
                <p className="sidebar-empty">No trips yet</p>
              ) : (
                <>
                  {visibleTrips.map((trip) => (
                    <div
                      key={trip.ID}
                      className="sidebar-item trip-history-item"
                      onClick={() => handleOpenTrip(trip.ID)}
                    >
                      <div className="sidebar-item-info">
                        <span className="sidebar-item-title">
                          {trip.STARTLOC} → {trip.ENDLOC}
                        </span>
                        <div className="sidebar-item-meta">
                          <span className="sidebar-item-sub">{trip.STARTDATE}</span>
                          <span
                            className={`trip-tag ${
                              trip.type === "Upcoming" ? "upcoming" : "past"
                            }`}
                          >
                            {trip.type}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}

                  {allTrips.length > 3 && (
                    <div className="sidebar-trip-actions">
                      {tripLimit < allTrips.length && (
                        <button
                          className="sidebar-more-btn"
                          onClick={() => setTripLimit((prev) => prev + 5)}
                        >
                          Show more ({allTrips.length - tripLimit} left)
                        </button>
                      )}
                      {tripLimit > 3 && (
                        <button
                          className="sidebar-more-btn muted"
                          onClick={() => setTripLimit(3)}
                        >
                          Show less
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="sidebar-section">
              <div className="sidebar-section-header">
                <p className="sidebar-section-title">Chat History</p>
                {chats.length > 0 && (
                  <span className="sidebar-count">{chats.length}</span>
                )}
              </div>

              {chats.length === 0 ? (
                <p className="sidebar-empty">No chats found</p>
              ) : (
                <>
                  {visibleChats.map((ch) => (
                    <div
                      key={ch.id}
                      className={`sidebar-item chat-history-item ${
                        ch.id === chatId ? "active" : ""
                      }`}
                      onClick={() => handleOpenChat(ch.id)}
                    >
                      <span className="chat-dot" />
                      <div className="sidebar-item-info">
                        <span className="sidebar-item-title">{ch.id}</span>
                        <span className="sidebar-item-sub">{ch.updatedAt}</span>
                      </div>
                      <button
                        className="sidebar-delete-btn"
                        onClick={(e) => handleDeleteChat(e, ch.id)}
                        title="Delete Chat"
                      >
                        ×
                      </button>
                    </div>
                  ))}

                  {chats.length > 10 && (
                    <div className="sidebar-trip-actions">
                      {chatLimit < chats.length && (
                        <button
                          className="sidebar-more-btn"
                          onClick={() => setChatLimit((prev) => prev + 10)}
                        >
                          Show more ({chats.length - chatLimit} left)
                        </button>
                      )}
                      {chatLimit > 10 && (
                        <button
                          className="sidebar-more-btn muted"
                          onClick={() => setChatLimit(10)}
                        >
                          Show less
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </aside>

      <div className="chat-main">
        {/* HEADER */}
        <div className="chat-header-modern">
          {/* Left Buttons */}
          <div className="header-left-modern">
            <button
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="modern-btn sidebar-toggle-btn"
              title="Toggle Sidebar"
            >
              ☰
            </button>
          </div>

          <h2 className="chat-title-modern">{chatId}</h2>

          {/* Right Buttons */}
          <div className="header-right-modern">
            <button className="modern-btn secondary" onClick={openProfile}>
              Profile
            </button>

            <button className="modern-btn danger-outline" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>

        <div ref={responseRef} className="response-container">
          {response.length === 0 ? (
            <div className="empty-state">
              <p className="empty-title"><strong>Welcome to Soltic Chat!</strong></p>
              <p className="empty-subtitle">Start a conversation below</p>
            </div>
          ) : (
            <div className="chat-messages">
              {response.map((chat, index) => (
                <div key={index} className="message-group">
                  <div className="user-message-container">
                    <div className="user-message"><p>{chat.message}</p></div>
                  </div>

                  {chat.response && (
                    <div className="bot-message-container">
                      <div className="bot-message">
                        <ReactMarkdown>{chat.response}</ReactMarkdown>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="input-container">
          <form onSubmit={handleSubmit} className="input-form">
            <input
              type="text"
              onChange={(e) => setmessage(e.target.value)}
              value={message}
              placeholder="Type your message..."
              className="message-input"
            />
            <button type="submit" disabled={!message.trim()} className="submit-button">
              ➤
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}