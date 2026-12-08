# Deploying Shivraj 3D Cyber-Anime Portfolio to AWS

Everything in this project is ready for **any** AWS hosting option with zero third-party `npm` build dependencies.

---

## Option 1: AWS S3 + CloudFront (Fastest, Global CDN, Lowest Cost)

1. Build the static bundle (`./dist`):
   ```bash
   npm run build
   ```
2. Upload `./dist` to your S3 bucket (or drag-and-drop the contents of `dist/` into the S3 Console):
   ```bash
   aws s3 sync ./dist s3://shivraj-portfolio-bucket --delete
   ```
3. If using **S3 Static Website Hosting**:
   - Index document: `index.html`
   - Error document: `404.html`
4. If using **CloudFront** in front of S3 (recommended for HTTPS on `shivraj.in`):
   - Default root object: `index.html`
   - Custom Error Response for HTTP `404` -> Response Page Path `/404.html`, HTTP Response Code `404` (triggers your Retro TV 404 Glitch page!)

---

## Option 2: AWS Amplify (Push to GitHub -> Auto-Deploy)

1. Push this folder to your GitHub (`https://github.com/Shivraj789`).
2. Open **AWS Amplify Console** -> **Deploy an app** -> select your GitHub repo.
3. Amplify automatically detects `amplify.yml` (runs `node build.js` and publishes `dist/`).
4. Add custom domain `shivraj.in` & `www.shivraj.in` in Amplify **Domain management**.

---

## Option 3: AWS EC2 / Lightsail (Node.js + PM2 + Nginx — replaces current Express server)

1. Upload `shivraj-3d-portfolio-aws.zip` (or `scp` the folder) to your EC2 instance:
   ```bash
   scp -i your-key.pem shivraj-3d-portfolio-aws.zip ubuntu@YOUR_EC2_IP:~/
   ssh -i your-key.pem ubuntu@YOUR_EC2_IP
   unzip shivraj-3d-portfolio-aws.zip -d shivraj-3d-portfolio
   cd shivraj-3d-portfolio
   ```
2. Start with PM2 (or `node server.js`):
   ```bash
   npm install -g pm2
   pm2 start ecosystem.config.cjs
   pm2 save
   ```
3. Point Nginx reverse proxy (`80`/`443` -> `127.0.0.1:3080`):
   ```nginx
   server {
       server_name shivraj.in www.shivraj.in;
       location / {
           proxy_pass http://127.0.0.1:3080;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }
   }
   ```

---

## Option 4: AWS Elastic Beanstalk / App Runner / ECS

- **Elastic Beanstalk (Node.js)**: Upload `shivraj-3d-portfolio-aws.zip` directly in the Elastic Beanstalk Console (`Procfile` + `package.json` + `/health` endpoint are preconfigured).
- **AWS App Runner / ECS**: Uses the included `Dockerfile` on port `3080` with `/health` health check.
