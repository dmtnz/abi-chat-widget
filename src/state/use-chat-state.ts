import { useEffect, useState } from "preact/hooks";
import type { ChatState, ChatStore } from "./chat-store";

/** Conecta un componente al estado del chat y lo vuelve a pintar cuando cambia. */
export function useChatState(store: ChatStore): ChatState {
  const [state, setState] = useState(store.getState());

  useEffect(() => {
    const unsubscribe = store.subscribe(() => setState(store.getState()));
    // Por si cambió entre el primer render y la suscripción.
    setState(store.getState());
    return unsubscribe;
  }, [store]);

  return state;
}
