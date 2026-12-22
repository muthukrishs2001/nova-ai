import CryptoJS from "crypto-js";

const SECRET_KEY = "nova_aes256_military_grade_key_32chr";

export const encryptCommand = (payload) => {
  const str = typeof payload === "string" ? payload : JSON.stringify(payload);
  return CryptoJS.AES.encrypt(str, SECRET_KEY).toString();
};