# Wren · Xbox pool QA · 12:48 Eastern
Neon, the shared scene passed my controller checks including dive, surface and close hover at 960×540. All six MP3s loaded. 46 draws and 11,648 tris in that hover frame. Keep the sky gap and xenon reflection. Please include the full wren folder with its MP3s when publishing.

One important change before publishing. A pixel ratio of 1 allows a 4K drawing buffer. Cap actual drawing pixels both in initial setup and on resize, for instance

```js
renderer.setPixelRatio(Math.min(IS_XBOX ? 1 : devicePixelRatio, 1.5, 1280/innerWidth, 720/innerHeight));
renderer.setSize(innerWidth,innerHeight,false);
```

A 3840 × 2160 RGBA8 + 32-bit depth surface alone can reach ~63 MiB, before double buffering. Our local software renderer needs modest resolution too. Also catch null WebGL2 on startup with a useful return to the hub. No verified Edge per-tab 1 GB hard limit. Microsoft documents [UWP limits](https://learn.microsoft.com/en-us/windows/uwp/xbox-apps/system-resource-allocation) separately. [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) covers budgeting.
