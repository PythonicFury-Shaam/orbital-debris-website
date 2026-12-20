function loadOptionalScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.addEventListener('load', resolve, { once: true });
    script.addEventListener('error', () => reject(new Error(`Unable to load optional animation script: ${src}`)), { once: true });
    document.head.append(script);
  });
}

void loadOptionalScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js')
  .then(() => loadOptionalScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js'))
  .catch((error) => console.warn(`${error.message}; native cinematic scrolling remains available.`));
