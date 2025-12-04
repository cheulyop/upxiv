# Deployment Guide

This project is designed to be deployed as a separated Client (Frontend) and Server (Backend), sharing a Supabase database.

## 1. Database (Supabase)

Ensure your Supabase project is set up with the schema provided in `supabase/migrations/`.
You will need your **Project URL** and **anon/public key**.

## 2. Server Deployment (Render)

We recommend [Render](https://render.com) for the backend as it offers a free tier that supports Docker/Python web services.

1.  **Create a Web Service** on Render.
2.  **Connect your GitHub repository**.
3.  **Settings**:
    *   **Root Directory**: `server`
    *   **Runtime**: Python 3
    *   **Build Command**: `pip install -r requirements.txt`
    *   **Start Command**: `uvicorn main:app --host 0.0.0.0 --port 10000`
4.  **Environment Variables**:
    Add the following in the Render dashboard:
    *   `SUPABASE_URL`: Your Supabase URL.
    *   `SUPABASE_KEY`: Your Supabase Service Role Key (or Anon Key, but Service Role preferred for backend ingestion).
    *   `UPSTAGE_API_KEY`: API Key for Upstage (Solar LLM/Embeddings).
    *   `OPENAI_API_KEY`: (Optional) If using OpenAI models.
    *   `GEMINI_API_KEY`: (Optional) If using Gemini models.

> **Note**: On the free tier, Render spins down after inactivity. The first request might take 50+ seconds. You can set up a free uptime monitor (like UptimeRobot) to ping `https://<your-app>.onrender.com/health` every 5 minutes to prevent this.

## 3. Client Deployment (Vercel)

We recommend [Vercel](https://vercel.com) for the frontend.

1.  **Import Project** on Vercel.
2.  **Select Directory**: `client`.
3.  **Framework Preset**: Vite (should be auto-detected).
4.  **Environment Variables**:
    *   `VITE_SUPABASE_URL`: Your Supabase URL.
    *   `VITE_SUPABASE_ANON_KEY`: Your Supabase Anon Key.
    *   `VITE_API_URL`: The URL of your deployed Render server (e.g., `https://my-app.onrender.com`). **Do not include a trailing slash.**

## 4. Verification

1.  Open your Vercel URL.
2.  Check the "Feed" to ensure it loads papers (connects to Supabase).
3.  Try to chat with a paper (connects to Render Backend).
4.  If chat fails, check the browser console and Render logs.

## Cost Optimization (Hackathon Mode)

*   **Render**: Free Web Service (0$/mo).
*   **Vercel**: Hobby Plan (0$/mo).
*   **Supabase**: Free Tier (0$/mo).
*   **Upstage/OpenAI**: Pay per usage (API credits).

This setup is entirely free for infrastructure, costing only API credits for the LLM providers.
