import { useSyncExternalStore } from "react";
import { ChatApp } from "./chat/ChatApp";
import { ExitConfirm } from "./chat/ExitConfirm";
import { I18nProvider } from "./chat/i18n";
import { AppStandalone } from "./chat/apps/AppStandalone";
import { GreetDemo } from "./greet/GreetDemo";
import { createRefcountedStore } from "./chat/state/createRefcountedStore";

let hash = window.location.hash;

function onHashChange() {
  const next = window.location.hash;
  if (next === hash) return;
  hash = next;
  store.emit();
}

const store = createRefcountedStore(
  () => window.addEventListener("hashchange", onHashChange),
  () => window.removeEventListener("hashchange", onHashChange),
);

const getHash = () => hash;

export default function App() {
  const route = useSyncExternalStore(store.subscribe, getHash);

  const standaloneApp = route.match(/^#\/app\/(.+)$/)?.[1];

  return (
    <I18nProvider>
      {standaloneApp ? (
        <AppStandalone key={standaloneApp} appId={standaloneApp} />
      ) : route === "#/greet" ? (
        <GreetDemo />
      ) : (
        <ChatApp />
      )}
      <ExitConfirm />
    </I18nProvider>
  );
}
