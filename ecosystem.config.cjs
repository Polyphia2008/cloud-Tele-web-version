module.exports = {
  apps: [
    {
      name: "webapp",
      script: "npx",
      args: "next start -p 3000 -H 0.0.0.0",
      env: { NODE_ENV: "production", BACKEND_URL: "http://127.0.0.1:8091" },
      watch: false,
      instances: 1,
      exec_mode: "fork",
    },
  ],
};
