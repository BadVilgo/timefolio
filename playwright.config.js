module.exports = {
  use: { channel: process.env.CHROME_CHANNEL || "chrome" },
  timeout: 15000,
  workers: 1,
};
