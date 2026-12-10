import multer from multer
const upload = multer({
    Storage:multer.memoryStorage(),
    limits:{
        fileSize : 10*1024*1024 
    },
    fileFilter:(req , file , cb)=>{
        if(!file.mimetype.startsWith("image/")){
            return cb(new Error ("Only Image Files are Allowed"));
        }
        cb (null , true);
    }
});
export default upload;