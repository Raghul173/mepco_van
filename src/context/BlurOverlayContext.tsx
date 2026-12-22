import React, {
  ComponentRef,
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { BlurTargetView } from 'expo-blur';

type Listener = () => void;

class PortalStore {
  private entries = new Map<string, React.ReactNode>();
  private listeners = new Set<Listener>();

  set(key: string, node: React.ReactNode) {
    this.entries.set(key, node);
    this.emit();
  }

  delete(key: string) {
    if (this.entries.delete(key)) {
      this.emit();
    }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getNodes(): { key: string; node: React.ReactNode }[] {
    return Array.from(this.entries.entries()).map(([key, node]) => ({ key, node }));
  }

  private emit() {
    this.listeners.forEach((listener) => listener());
  }
}

interface BlurOverlayContextValue {
  blurTargetRef: React.RefObject<ComponentRef<typeof View> | null>;
  portalStore: PortalStore;
}

const BlurOverlayContext = createContext<BlurOverlayContextValue | null>(null);

function PortalOutlet({ store }: { store: PortalStore }) {
  const [, setVersion] = useState(0);

  useEffect(() => {
    return store.subscribe(() => setVersion((v) => v + 1));
  }, [store]);

  const nodes = store.getNodes();
  if (nodes.length === 0) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {nodes.map(({ key, node }) => (
        <React.Fragment key={key}>{node}</React.Fragment>
      ))}
    </View>
  );
}

/**
 * Provides a root-level BlurTargetView and sibling overlay portal so frosted
 * center modals blur the entire screen (including floating tab bars) on both
 * iOS and Android.
 */
export function BlurOverlayProvider({ children }: { children: React.ReactNode }) {
  const blurTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const portalStore = useMemo(() => new PortalStore(), []);

  const value = useMemo(
    () => ({ blurTargetRef, portalStore }),
    [portalStore]
  );

  return (
    <BlurOverlayContext.Provider value={value}>
      <View style={styles.root}>
        <BlurTargetView ref={blurTargetRef} style={styles.root}>
          {children}
        </BlurTargetView>
        <PortalOutlet store={portalStore} />
      </View>
    </BlurOverlayContext.Provider>
  );
}

export function useBlurOverlay(): BlurOverlayContextValue {
  const ctx = useContext(BlurOverlayContext);
  if (!ctx) {
    throw new Error('useBlurOverlay must be used within a BlurOverlayProvider');
  }
  return ctx;
}

export function OverlayPortal({ children }: { children: React.ReactNode }) {
  const { portalStore } = useBlurOverlay();
  const id = useId();

  useEffect(() => {
    portalStore.set(id, children);
  }, [portalStore, id, children]);

  useEffect(() => {
    return () => {
      portalStore.delete(id);
    };
  }, [portalStore, id]);

  return null;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
