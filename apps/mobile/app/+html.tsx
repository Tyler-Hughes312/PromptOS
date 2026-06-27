import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover"
        />
        <meta name="theme-color" content="#0a0a0f" />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body, #root {
                height: 100%;
                width: 100%;
                margin: 0;
                padding: 0;
                background: #0a0a0f;
                overscroll-behavior: none;
                -webkit-text-size-adjust: 100%;
              }
              body {
                overflow: hidden;
              }
              input, textarea, select {
                font-size: 16px;
              }
              @font-face {
                font-family: ionicons;
                src: url("https://unpkg.com/@expo/vector-icons@15.1.1/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf") format("truetype");
                font-weight: normal;
                font-style: normal;
                font-display: block;
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
