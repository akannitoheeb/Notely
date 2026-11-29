# AI Lecturer on Vercel (page + secure API together)

Structure:
  index.html        the lecturer page
  api/lecture.js    the secure AI proxy (Gemini first, Groq backup)
  vercel.json       gives the function up to 30 seconds

## Steps
1. Get free keys: Gemini (aistudio.google.com) and Groq (console.groq.com).
2. Create a GitHub repo and upload all of these files, keeping the `api` folder as it is.
3. Go to vercel.com, sign in with GitHub, Add New -> Project, pick the repo, then Deploy.
4. In the Vercel project: Settings -> Environment Variables, add:
     GEMINI_API_KEY = your Gemini key
     GROQ_API_KEY   = your Groq key
5. Deployments -> Redeploy (so the keys take effect).
6. Open your Vercel link and test with some notes.

No key goes into index.html or GitHub. If a model name stops working, set GEMINI_MODEL or GROQ_MODEL as an environment variable.
