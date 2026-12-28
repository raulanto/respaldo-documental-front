declare module 'prismjs' {
  interface PrismApi {
    highlightAllUnder(element: Element): void;
  }

  const prism: PrismApi;
  export default prism;
}
