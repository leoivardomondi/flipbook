import {useEffect, useState, type RefObject} from 'react';

type Size = {width: number; height: number};

export function useResizeObserver(target: RefObject<HTMLElement>): Size {
  const [size, setSize] = useState<Size>({width: 0, height: 0});

  useEffect(() => {
    const element = target.current;
    if (!element) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const {width, height} = entry.contentRect;
      setSize({width, height});
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [target]);

  return size;
}
