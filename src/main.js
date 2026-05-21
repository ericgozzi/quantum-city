import { createApp } from "vue";
import "./style.css";
import "v-network-graph/lib/style.css";
import App from "./App.vue";
import VNetworkGraph from "v-network-graph";

const app = createApp(App);
// register v-network-graph plugin so <NetworkGraph> is available globally
app.use(VNetworkGraph);
app.mount("#app");
