// Create the S3 Client and the uploads the Image to the backblaze storage 
import dotenv from "dotenv";
dotenv.config();

import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import {randomUUID} from "crypto";

const s3 = new S3Client({
    endpoint : process.env.B2_ENDPOINT,
    region:process.env.B2_REGION,
    credentials:{
        accessKeyId:process.env.B2_KEY_ID,
        secretAccessKey:process.env.B2_APPLICATION_KEY
    }
})
