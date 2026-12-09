// content.js
const container = document.createElement('div');
container.id = 'spotify-lyrics-root';
document.body.appendChild(container);

const shadow = container.attachShadow({ mode: 'closed' });
const box = document.createElement('div');
box.innerHTML = `
  <div class="lyrics-card">
    <h4 id="song-title">Loading...</h4>
    <div id="lyrics-content"></div>
  </div>
`;
shadow.appendChild(box);