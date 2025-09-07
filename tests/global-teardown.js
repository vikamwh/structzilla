module.exports = async () => {
  const { stop } = require('./xvfb-manager');
  stop();
};

