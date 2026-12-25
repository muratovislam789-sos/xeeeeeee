import 'dotenv/config'
import { v2 as cloudinary } from 'cloudinary'

const credentials = {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME?.trim(),
  api_key: process.env.CLOUDINARY_API_KEY?.trim(),
  api_secret: process.env.CLOUDINARY_API_SECRET?.trim(),
}
if (Object.values(credentials).every(Boolean)) cloudinary.config(credentials)
cloudinary.config({ secure: true })
export function hasCloudinary() {
  const { cloud_name, api_key, api_secret } = cloudinary.config()
  return Boolean(cloud_name && api_key && api_secret)
}
export default cloudinary
