module.exports = {
  apps: [
    {
      name: 'shivraj-3d-portfolio',
      script: './server.js',
      instances: 1,
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: 'production',
        HOST: '0.0.0.0',
        PORT: 3080,
      },
    },
  ],
};
