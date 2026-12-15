import {readFile, writeFile} from 'node:fs/promises';

const readSource = (name) => readFile(new URL(`src/${name}`, import.meta.url), 'utf8');
const [styles, scene, contrast] = await Promise.all([
  readSource('styles.css'),
  readSource('scene.js'),
  readSource('contrast.js'),
]);
const inlineScript = (source) => source.replaceAll('</script', '<\\/script');
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Aquora</title>
<link rel="icon" href="data:,">
<style>
${styles}</style>
</head>
<body>
<div id="app"></div>
<script type="module">
${inlineScript(scene)}</script>
<script>
${inlineScript(contrast)}</script>
</body>
</html>
`;

await writeFile(new URL('index.html', import.meta.url), html);
console.log('Built aquora/index.html from aquora/src');
