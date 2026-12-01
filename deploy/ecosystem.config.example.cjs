// Example pm2 ecosystem config for production Linux servers behind Caddy/Nginx.
// Copy to deploy/ecosystem.config.cjs and adjust paths & port for your server.
module.exports = {
  apps: [
    {
      name: "u-market",
      cwd: "/opt/u-market",
      script: "node_modules/next/dist/bin/next",
      args: "start -H 127.0.0.1 -p 3000",
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        HOST: "127.0.0.1",
        HOSTNAME: "127.0.0.1",
        PORT: "3000",
        TRUST_PROXY: "1",
      },
    },
  ],
};
