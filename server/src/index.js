const major = Number(process.versions.node.split('.')[0]);
if (major < 22) {
  console.error(`CampusMatch needs Node 22 or newer (you have ${process.versions.node}).`);
  console.error('Termux: run "pkg upgrade nodejs".');
  process.exit(1);
}

const { createApp } = await import('./app.js');
const { config } = await import('./config.js');

createApp().listen(config.port, () => {
  console.log(`CampusMatch running on http://localhost:${config.port}`);
  if (!config.isProd) {
    console.log('Dev mode: verification codes are shown on screen and no email is sent.');
  }
});
