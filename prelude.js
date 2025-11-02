(function(){
  try {
    // Suppress intrusive alerts from dependencies; route to console instead.
    const noopAlert = function(msg){ try{ console.warn(String(msg)); }catch(_){} };
    if (typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert = noopAlert;
    }
  } catch(_) {}
})();

