interface Window {
  storage: {
    get: (key: string, persistent?: boolean) => Promise<{ value?: string } | null>;
    set: (key: string, value: string, persistent?: boolean) => Promise<void>;
  };
}
