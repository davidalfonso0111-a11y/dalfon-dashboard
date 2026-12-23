// Ontvangt meldingen van het dashboard. Bewaart niets en onderschept geen verzoeken.

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    // Onleesbaar bericht: toch iets tonen, want iPhone trekt anders de toestemming in.
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "DALFON", {
      body: data.body || "Er is iets nieuws in je dashboard.",
      icon: "/icon-192.png",
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window" });
      if (windows.length > 0) {
        try {
          const client = await windows[0].focus();
          await client.navigate(url.href);
          return;
        } catch {
          // Niet gelukt om het open venster te gebruiken: open een nieuw.
        }
      }
      await self.clients.openWindow(url.href);
    })(),
  );
});
