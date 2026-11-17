// Forge function handlers referenced from manifest.yml (handler: index.<name>).
// Slice 1: dev chain panel only. Slices 2-3 add MCP actions, Archivist, connector, trigger.
export { handler as devChainPanel } from './dev/chain-panel-resolver';
