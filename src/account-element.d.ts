import type { HTMLAttributes } from "react";

// The account button of https://pixenor.com/account.js
declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "pixenor-account": HTMLAttributes<HTMLElement>;
    }
  }
}
