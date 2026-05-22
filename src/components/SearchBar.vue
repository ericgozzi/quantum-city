<template>
    <form class="search-bar" @submit.prevent="onSearch">
        <input type="text" v-model="searchQuery" placeholder="Search..." />
        <button type="submit">Search</button>
    </form>
</template>

<script>
import { onMounted, ref } from "vue";
import { question } from "../store/store.js";

export default {
    setup() {
        const searchQuery = ref("");
        function onSearch() {
            question.value = searchQuery.value;
            console.log(question.value);
        }
        return {
            searchQuery,
            onSearch,
        };
    },
};
</script>
<style>
.search-bar {
    position: fixed;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px;
    background-color: #f5f5f5;
}
</style>
