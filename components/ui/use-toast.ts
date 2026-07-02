"use client";

import * as React from "react";

type Toast = {
  id: string;
  title?: string;
  description?: string;
};

type ToastState = {
  toasts: Toast[];
};

const listeners: Array<(state: ToastState) => void> = [];
let memoryState: ToastState = { toasts: [] };

function dispatch(state: ToastState) {
  memoryState = state;
  listeners.forEach((listener) => listener(state));
}

export function toast(input: Omit<Toast, "id">) {
  const id = crypto.randomUUID();
  dispatch({ toasts: [{ id, ...input }, ...memoryState.toasts].slice(0, 3) });
  setTimeout(() => {
    dispatch({ toasts: memoryState.toasts.filter((item) => item.id !== id) });
  }, 5000);
}

export function useToast() {
  const [state, setState] = React.useState<ToastState>(memoryState);

  React.useEffect(() => {
    listeners.push(setState);
    return () => {
      const index = listeners.indexOf(setState);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    };
  }, []);

  return {
    ...state,
    toast
  };
}
