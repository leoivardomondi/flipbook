import React, { useCallback, useEffect, useRef, useState } from 'react';
import HTMLFlipBook from 'react-pageflip';

interface FlipbookProps {
  pages: { dataUrl: string }[];
  currentPage: number;
  onFlip?: (pageIndex: number) => void;
}

export const Flipbook = ({ pages, currentPage, onFlip }: FlipbookProps) => {
  const flipBookRef = useRef<any>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const parent = containerRef.current.parentElement;
        const width = parent ? parent.clientWidth : window.innerWidth;
        const height = parent ? parent.clientHeight : window.innerHeight;
        
        // PDF aspect ratio is usually 1:1.414 (A4)
        const aspectRatio = 1.414;
        const isMobile = window.innerWidth < 768;
        
        let bookWidth, bookHeight;

        if (isMobile) {
          // On mobile, prioritize width
          bookWidth = width - 20; // small margin
          bookHeight = bookWidth * aspectRatio;
          
          if (bookHeight > height - 100) { // account for controls
            bookHeight = height - 100;
            bookWidth = bookHeight / aspectRatio;
          }
        } else {
          bookWidth = width * 0.9;
          bookHeight = bookWidth * aspectRatio;

          if (bookHeight > height * 0.8) {
            bookHeight = height * 0.8;
            bookWidth = bookHeight / aspectRatio;
          }
        }

        setDimensions({ width: Math.floor(bookWidth), height: Math.floor(bookHeight) });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  useEffect(() => {
    if (flipBookRef.current && flipBookRef.current.pageFlip()) {
      const pageFlip = flipBookRef.current.pageFlip();
      if (pageFlip.getCurrentPageIndex() !== currentPage) {
        pageFlip.flip(currentPage);
      }
    }
  }, [currentPage]);

  const onPageFlip = useCallback((e: any) => {
    if (onFlip) {
      onFlip(e.data);
    }
  }, [onFlip]);

  if (dimensions.width === 0) {
    return <div ref={containerRef} className="w-full h-full min-h-[500px]" />;
  }

  return (
    <div ref={containerRef} className="w-full h-full flex items-center justify-center overflow-hidden">
      <HTMLFlipBook
        width={dimensions.width}
        height={dimensions.height}
        size="fixed"
        minWidth={100}
        maxWidth={2000}
        minHeight={100}
        maxHeight={3000}
        maxShadowOpacity={0.3}
        showCover={false}
        mobileScrollSupport={true}
        onFlip={onPageFlip}
        ref={flipBookRef}
        className="flipbook-2d"
        startPage={currentPage}
        drawShadow={true}
        flippingTime={600}
        usePortrait={true}
        startZIndex={0}
        autoSize={true}
        clickEventForward={true}
        useMouseEvents={true}
        swipeDistance={30}
        showPageCorners={false}
        disableFlipByClick={false}
        style={{}}
      >
        {pages.map((page, index) => (
          <div key={index} className="page bg-white">
            <img 
              src={page.dataUrl} 
              alt={`Page ${index + 1}`} 
              className="w-full h-full object-contain pointer-events-none"
              referrerPolicy="no-referrer"
            />
          </div>
        ))}
      </HTMLFlipBook>
    </div>
  );
};
