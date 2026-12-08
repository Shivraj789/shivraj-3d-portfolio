# Host on GitHub & Deploy to Vercel (or GitHub Pages)

## Step 1: Push this Project to GitHub (`Shivraj789`)

From `/Users/shivrajsingh/.gemini/antigravity/scratch/shivraj-3d-portfolio`:

```bash
# Option A: Using GitHub CLI (creates repo & pushes immediately)
gh repo create shivraj-3d-portfolio --public --source=. --remote=origin --push

# Option B: Manual GitHub remote
git remote add origin https://github.com/Shivraj789/shivraj-3d-portfolio.git
git branch -M main
git push -u origin main
```

---

## Step 2: Deploy to Vercel (Connected to GitHub)

1. Go to **https://vercel.com/new** and sign in with GitHub (`Shivraj789`).
2. Click **Import** next to `shivraj-3d-portfolio`.
3. Vercel automatically reads `vercel.json` (`node build.js` -> `dist/`). Click **Deploy**.
4. In Vercel **Settings -> Domains**, add `shivraj.in` and `www.shivraj.in`.

Or deploy straight from terminal:
```bash
npx vercel --prod
```

---

## Step 3: Automatic GitHub Pages Hosting (Included!)

Once pushed to `main`, `.github/workflows/deploy-gh-pages.yml` is already set up.
1. Open your GitHub repository -> **Settings -> Pages**.
2. Under **Build and deployment -> Source**, select **GitHub Actions**.
3. Your site automatically deploys to `https://shivraj789.github.io/shivraj-3d-portfolio/` on every push to `main`!
