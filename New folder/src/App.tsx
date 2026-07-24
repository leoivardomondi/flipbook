import {useEffect, useState} from 'react';
import Dashboard from './components/Dashboard';
import FlipbookViewer from './components/FlipbookViewer';
import {
  deleteFlipbook,
  getFlipbookBlob,
  loadCatalog,
  saveFlipbook,
  type FlipbookMeta,
  updateFlipbookTitle,
} from './lib/storage';

export default function App() {
  const [catalog, setCatalog] = useState<FlipbookMeta[]>([]);
  const [active, setActive] = useState<{meta: FlipbookMeta; blob: Blob} | null>(null);

  useEffect(() => {
    setCatalog(loadCatalog());
  }, []);

  useEffect(() => {
    if (active) return;
    document.title = 'Flipbook Library';
    const description = 'Upload PDFs and read them as premium flipbooks.';

    const setMeta = (key: string, value: string, isProperty = false) => {
      const selector = isProperty ? `meta[property="${key}"]` : `meta[name="${key}"]`;
      let element = document.querySelector(selector) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement('meta');
        if (isProperty) {
          element.setAttribute('property', key);
        } else {
          element.setAttribute('name', key);
        }
        document.head.appendChild(element);
      }
      element.setAttribute('content', value);
    };

    setMeta('description', description);
    setMeta('og:title', 'Flipbook Library', true);
    setMeta('og:description', description, true);
  }, [active]);

  const refreshCatalog = () => {
    setCatalog(loadCatalog());
  };

  const handleUpload = async (file: File) => {
    const title = file.name.replace(/\.pdf$/i, '');
    const meta = await saveFlipbook(file, title || 'Untitled Flipbook');
    refreshCatalog();
    setActive({meta, blob: file});
  };

  const handleOpen = async (id: string) => {
    const meta = catalog.find((item) => item.id === id);
    if (!meta) return;
    const blob = await getFlipbookBlob(id);
    if (!blob) return;
    setActive({meta, blob});
  };

  const handleRename = async (id: string, title: string) => {
    await updateFlipbookTitle(id, title);
    refreshCatalog();
    if (active?.meta.id === id) {
      setActive({meta: {...active.meta, title}, blob: active.blob});
    }
  };

  const handleDelete = async (id: string) => {
    await deleteFlipbook(id);
    refreshCatalog();
    if (active?.meta.id === id) {
      setActive(null);
    }
  };

  if (active) {
    return (
      <FlipbookViewer
        file={active.blob}
        title={active.meta.title}
        onExit={() => setActive(null)}
      />
    );
  }

  return (
    <Dashboard
      catalog={catalog}
      onUpload={handleUpload}
      onOpen={handleOpen}
      onRename={handleRename}
      onDelete={handleDelete}
    />
  );
}
