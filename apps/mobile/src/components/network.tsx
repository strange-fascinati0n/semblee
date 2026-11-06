import * as Network from 'expo-network';
import { createContext, useContext, useMemo, useState, useEffect, type ReactNode } from 'react';

const NetworkContext = createContext({ online: true });

export const useNetwork = () => useContext(NetworkContext);

export function NetworkProvider({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    void Network.getNetworkStateAsync().then((state) => setOnline(state.isConnected !== false));
    const subscription = Network.addNetworkStateListener((state) =>
      setOnline(state.isConnected !== false),
    );
    return () => subscription.remove();
  }, []);

  const value = useMemo(() => ({ online }), [online]);
  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
}
