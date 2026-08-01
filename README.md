# AuraCraft Studio

IMPORTANT: Do NOT redesign, do NOT change the CSS styles, and do NOT alter the gorgeous UI/colors of the uploaded project. Keep the original HTML/CSS structure from the ZIP 100% intact as a pixel-perfect clone. 

Please perform only the following functional upgrades and text replacements:

1. BRAND NAME REPLACEMENT (No Style Changes):

   - Replace every text occurrence of "Leonardo.ai" or "Leonardo" in the HTML and JS files with "AuraCraft.ai" (or "AuraCraft"). Keep the exact same fonts, colors, and styling classes.

2. INTEGRATE THE TOKEN SYSTEM (⚡ Credits):

   - Locate the user profile or credit section in the HTML (or add a beautiful indicator in the existing sidebar maintaining the exact design language).

   - Set the initial balance to "150 ⚡ tokens".

   - Each time the user clicks the existing "Generate" button, deduct 5 tokens from this balance. Update the UI text dynamically.

3. ACTIVATE 100% WORKING FREE IMAGE GENERATION (Zero Cost Backend):

   - Hook into the existing frontend JavaScript file (or script tag) that handles the prompt submission.

   - When the user clicks the "Generate" button, trigger the existing loading animation/state in your code.

   - Fetch a real AI image instantly and for FREE using the Pollinations AI API. Construct the API URL dynamically inside the existing generation function:

     `https://image.pollinations.ai/prompt/${encodeURIComponent(promptInputText)}?width=${width}&height=${height}&seed=${Math.floor(Math.random() * 100000)}&nologo=true`

   - Map the user's selected Aspect Ratio from the existing sidebar selectors to actual dimensions:

     * If 1:1 is selected -> width: 1024, height: 1024

     * If 16:9 is selected -> width: 1024, height: 576

     * If 9:16 is selected -> width: 576, height: 1024

   - Inject the generated image URL directly into the existing gallery/generation feed container, using the exact same card layout, animations, and hover effects that are already present in the uploaded CSS.

4. DOWNLOAD BUTTON FUNCTIONALITY:

   - Ensure the download button on the generated image card functions properly, allowing the user to save the created image to their device.

Strictly preserve the uploaded layout, sidebar controls, buttons, and dark aesthetic. Do not rewrite files from scratch; only modify/patch them to enable these features.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ce1759b6-128b-4528-a63c-b982528c135c).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
