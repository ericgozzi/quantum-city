<template>
    <div class="graph-container">
        <v-network-graph
            class="graph"
            :nodes="nodes"
            :edges="edges"
            :configs="configs"
        />
    </div>
</template>

<script setup>
import { reactive, watch } from "vue";
import { VNetworkGraph } from "v-network-graph";
import { ForceLayout } from "v-network-graph/lib/force-layout";
import "v-network-graph/lib/style.css";
import { get_connections_of_a_question } from "../quantum_engine/city_engine.js";
import { question } from "../store/store.js";

const nodes = reactive({});
const edges = reactive({});

const configs = reactive({
    view: {
        zoomEnabled: false,
        panEnabled: false,
        autoPanAndZoomOnLoad: "center-zero",
        layoutHandler: new ForceLayout({
            positionFixedByDrag: false,
            createSimulation: (d3, nodes, edges) => {
                const forceLink = d3.forceLink(edges).id((d) => d.id);
                return d3
                    .forceSimulation(nodes)
                    .force("edge", forceLink.distance(50).strength(2))
                    .force("charge", d3.forceManyBody().strength(-7000))
                    .force("collision", d3.forceCollide().radius(40))
                    .force("center", d3.forceCenter())
                    .alphaMin(0.001);
            },
        }),
    },

    node: {
        normal: {
            color: "#ffffff",
            radius: 20,
            strokeWidth: 0,
            strokeColor: "#000000",
        },
        hover: {
            color: "#f0f0f0",
            radius: 50,
        },
        label: {
            visible: true,
            fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
            fontSize: 30,
            lineHeight: 1.2,
            color: "#000000",
            margin: 0,
            direction: "center",
        },
    },
    edge: {
        normal: {
            color: "#000000",
            width: 1,
        },
        hover: {
            color: "#000000",
            width: 1.5,
        },
        type: "straight",
    },
});

watch(
    question,
    async (newQuestion) => {
        const connections = await get_connections_of_a_question(
            "urbotheka",
            newQuestion,
        );
        buildGraph(connections);
    },
    { immediate: true },
);

function buildGraph(connections) {
    Object.keys(nodes).forEach((k) => delete nodes[k]);
    Object.keys(edges).forEach((k) => delete edges[k]);
    const seenEdges = new Set();
    connections.forEach((conn, index) => {
        const [source, target] = conn;
        if (source === target) return;
        if (!nodes[source]) nodes[source] = { name: source };
        if (!nodes[target]) nodes[target] = { name: target };
        const edgeKey1 = `${source}-${target}`;
        const edgeKey2 = `${target}-${source}`;
        if (!seenEdges.has(edgeKey1) && !seenEdges.has(edgeKey2)) {
            seenEdges.add(edgeKey1);
            edges[`edge${index}`] = { source, target };
        }
    });
}
</script>

<style scoped>
.graph-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background-color: #ffffff;
    overflow: hidden;
}
.graph {
    width: 100vw;
    height: 100vh;
}
</style>
