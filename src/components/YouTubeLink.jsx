import React from 'react';

// Round YouTube button that opens the product's video in a new tab.
export default function YouTubeLink({ url, productName, className = '' }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Watch ${productName} on YouTube`}
      title="Watch on YouTube"
      onClick={(e) => e.stopPropagation()}
      className={`h-9 w-9 rounded-full bg-white shadow-md flex items-center justify-center hover:scale-110 transition ${className}`}
    >
      <svg viewBox="0 0 24 24" className="w-5 h-5 text-red-600" fill="currentColor" aria-hidden="true">
        <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
      </svg>
    </a>
  );
}
