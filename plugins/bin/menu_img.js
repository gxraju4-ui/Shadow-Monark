// randomphotolink.js
import crypto from 'crypto';

const photoLinks = [
  "https://files.catbox.moe/19iwps.jpg",
  "https://files.catbox.moe/19iwps.jpg" ];

// Better randomness using crypto.randomInt (no modulo bias)
function getRandomPhoto() {
  const index = crypto.randomInt(0, photoLinks.length);
  return photoLinks[index];
}

export { getRandomPhoto };