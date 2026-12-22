const CryptoJS = require("crypto-js");

const SECRET_KEY = process.env.AES_SECRET_KEY || "nova_aes256_military_grade_key_32chr";

// டேட்டாவை பூட்டுதல் (Encrypt)
const encryptData = (data) => {
  const stringData = typeof data === "string" ? data : JSON.stringify(data);
  return CryptoJS.AES.encrypt(stringData, SECRET_KEY).toString();
};

// டேட்டாவை திறத்தல் (Decrypt)
const decryptData = (cipherText) => {
  try {
    const bytes = CryptoJS.AES.decrypt(cipherText, SECRET_KEY);
    const decryptedText = bytes.toString(CryptoJS.enc.Utf8);
    try {
      return JSON.parse(decryptedText);
    } catch {
      return decryptedText;
    }
  } catch (err) {
    return null;
  }
};

module.exports = { encryptData, decryptData };

