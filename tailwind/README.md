# Tailwind CSS

`Web/tailwind.css` sa generuje z tried použitých v `Web/*.html` a `Web/*.js`.
Pri nasadení ho automaticky zostaví GitHub Actions (`.github/workflows/static.yml`).

Na lokálny náhľad ho zostav z koreňa repozitára:

```sh
# s Node.js
npx tailwindcss@3.4.19 -c tailwind/tailwind.config.js -i tailwind/input.css -o Web/tailwind.css --minify

# bez Node.js – standalone binárka (https://github.com/tailwindlabs/tailwindcss/releases/tag/v3.4.19)
./tailwindcss-linux-x64 -c tailwind/tailwind.config.js -i tailwind/input.css -o Web/tailwind.css --minify
```

Počas úprav pridaj `--watch` namiesto `--minify`.
