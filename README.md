<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/62aa1ddb-39e9-41b5-bfa4-a6a515348a8d

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## NVIDIA OCR

The app can enrich uploaded PDF pages with NVIDIA `nemotron-ocr-v1` OCR results for scanned menus and future editable text boxes.

The default setup uses NVIDIA's hosted CV API endpoint:

Place this in `.env.local` before starting the server:

```env
NVIDIA_OCR_ENABLED=true
NVIDIA_OCR_MODEL=nvidia/nemotron-ocr-v1
NVIDIA_OCR_ENDPOINT=https://ai.api.nvidia.com/v1/cv/nvidia/nemotron-ocr-v1
NVIDIA_OCR_API_KEY=<your local NVIDIA API key>
```

For local or self-hosted NIM, set `NVIDIA_OCR_ENDPOINT=http://localhost:8000`; the server will call `/v1/infer` automatically. For hosted NVIDIA CV URLs like `https://ai.api.nvidia.com/v1/cv/nvidia/nemotron-ocr-v1`, the server calls the endpoint directly with the same payload shape as NVIDIA's Node sample:

```json
{
  "input": [
    {
      "type": "image_url",
      "url": "data:image/png;base64,..."
    }
  ]
}
```

The editor requests word-level OCR boxes so menu item names and prices can become editable. Hosted direct image payloads have a small base64 limit in NVIDIA's examples, so the server compresses oversized page images before sending them.

If you pasted an `nvapi-...` key anywhere visible, rotate it in NVIDIA before using it in production.

## Font Providers

Superadmins can manage provider settings from **Admin > App Configuration > Integration Keys**. Use that screen for API keys whenever possible so secrets are not hardcoded.

- **Google Fonts API Key:** enables the full Google Fonts catalog in the menu text editor. Without a key, the editor falls back to a smaller built-in catalog.
- **Adobe Fonts Web Project ID:** loads Adobe-hosted web fonts for browser previews when the project is licensed for this app.
- **NVIDIA OCR API Key:** can be added from the same screen for scanned-menu text detection.

Local development can also read `GOOGLE_FONTS_API_KEY`, `ADOBE_FONTS_PROJECT_ID`, and `NVIDIA_OCR_API_KEY` from `.env.local`.
