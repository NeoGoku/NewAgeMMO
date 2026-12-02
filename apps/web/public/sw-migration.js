self.addEventListener('activate', event => {
  event.waitUntil(caches.delete('nam-pages'));
});
