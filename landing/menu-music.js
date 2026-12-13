(() => {
 const theme = document.getElementById('front-theme');
 theme.volume = .41;
 const play = () => {
  if (!document.hidden && theme.paused) theme.play().catch(() => {});
 };
 // No extra screen: the first ordinary tap/click works when autoplay is blocked.
 document.addEventListener('click', (event) => { if(event.isTrusted)play(); }, true);
 document.addEventListener('keydown', (event) => { if(event.isTrusted)play(); }, true);
 document.addEventListener('visibilitychange', () => document.hidden ? theme.pause() : play());
 window.addEventListener('pagehide', () => theme.pause());
 window.addEventListener('pageshow', play);
 play();
})();
