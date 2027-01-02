<script setup lang="ts">
// Démos live de la page Text Animation (état par page).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { ref } from "vue"

defineProps<{
  /** Identifiant de la démo à afficher */
  demo:
    | "typed"
    | "cycle"
    | "rotating"
    | "counting"
    | "odometer"
    | "price"
    | "scrolling"
    | "shared"
    | "directive"
}>()

// — Un compteur, et un formaté —
const countA = ref(2048)
const toggleCount = () => {
  countA.value = countA.value === 2048 ? 900 : 2048
}
const countB = ref(0.994)

// — Un odomètre : la valeur change au clic —
const total = ref(1024)
const add = () => {
  total.value += 137
}

// — Un prix qui roule quand la formule change —
const price = ref(24.99)
const otherPlan = () => {
  price.value = price.value === 24.99 ? 39.5 : 24.99
}

// — Une valeur prise sur une échelle —
const target = ref(120)
const otherTarget = () => {
  target.value = target.value === 120 ? 45 : 120
}
</script>

<template>
  <!-- Typé, avec un curseur -->
  <div v-if="demo === 'typed'" class="demo-ta">
    <q-text-animation-typing
      text="Everything ships with its accessibility wiring already done."
      :duration="40"
      caret
      class="demo-ta--lg"
    ></q-text-animation-typing>
  </div>

  <!-- Un cycle de phrases -->
  <div v-else-if="demo === 'cycle'" class="demo-ta">
    <q-text-animation-typing :text="['fast by default', 'native where it counts', 'yours to change']" caret loop></q-text-animation-typing>
  </div>

  <!-- Un mot qui tourne dans une phrase -->
  <div v-else-if="demo === 'rotating'" class="demo-ta demo-ta--row">
    <span class="demo-ta--xl">Built for</span>
    <q-text-animation-rotating :text="['Expo', 'React Native', 'you']" :duration="1800" class="demo-ta--xl"></q-text-animation-rotating>
  </div>

  <!-- Un compteur, et un formaté -->
  <div v-else-if="demo === 'counting'" class="demo-ta demo-ta--col">
    <q-text-animation-counting :value="countA" class="demo-ta--xl"></q-text-animation-counting>
    <q-text-animation-counting
      :value="countB"
      :decimals="1"
      :format-options="{ style: 'percent', maximumFractionDigits: 1 }"
    ></q-text-animation-counting>
    <q-btn outline size="sm" label="Changer la valeur" @click="toggleCount"></q-btn>
  </div>

  <!-- Un odomètre -->
  <div v-else-if="demo === 'odometer'" class="demo-ta demo-ta--col">
    <q-text-animation-sliding :value="total" thousand-separator="," class="demo-ta--xl"></q-text-animation-sliding>
    <q-btn outline size="sm" :label="`+137 (${total})`" @click="add"></q-btn>
  </div>

  <!-- Un prix qui roule quand la formule change -->
  <div v-else-if="demo === 'price'" class="demo-ta demo-ta--col">
    <div class="demo-ta--row">
      <span class="demo-ta--xl">$</span>
      <q-text-animation-sliding :value="price" :decimals="2" class="demo-ta--xl"></q-text-animation-sliding>
      <span class="demo-ta__unit">/month</span>
    </div>
    <q-btn outline size="sm" label="Changer de formule" @click="otherPlan"></q-btn>
  </div>

  <!-- Une valeur prise sur une échelle -->
  <div v-else-if="demo === 'scrolling'" class="demo-ta demo-ta--col">
    <q-text-animation-scrolling :value="target" :step="15" highlight class="demo-ta--xl demo-ta--window"></q-text-animation-scrolling>
    <q-btn outline size="sm" :label="`Cible : ${target}`" @click="otherTarget"></q-btn>
  </div>

  <!-- Plusieurs parties sous une même racine -->
  <div v-else-if="demo === 'shared'" class="demo-ta demo-ta--row">
    <q-text-animation :duration="900" :delay="200" class="demo-ta--gap">
      <q-text-animation-counting :value="48" class="demo-ta--xl"></q-text-animation-counting>
      <span class="demo-ta--xl">of</span>
      <q-text-animation-counting :value="60" class="demo-ta--xl"></q-text-animation-counting>
    </q-text-animation>
  </div>

  <!-- La directive v-text-animation -->
  <div v-else-if="demo === 'directive'" class="demo-ta demo-ta--col">
    <p v-text-animation class="demo-ta__p">Bonjour le monde</p>
    <p v-text-animation:counting="2048" class="demo-ta__p demo-ta--num"></p>
    <p v-text-animation:rotating="['rapide', 'léger', 'à vous']" class="demo-ta__p"></p>
  </div>
</template>

<style scoped>
.demo-ta {
  max-width: 520px;
}
.demo-ta--col {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}
.demo-ta--row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.demo-ta--gap {
  gap: 8px;
}
.demo-ta--lg {
  font-size: 18px;
  font-weight: 500;
}
.demo-ta--xl {
  font-size: 28px;
  font-weight: 600;
  line-height: 1.2;
}
.demo-ta__unit {
  font-size: 13px;
  color: var(--muted-foreground);
  margin-left: 4px;
}
.demo-ta--window {
  width: 118px;
}
.demo-ta__p {
  margin: 0;
  font-size: 18px;
  min-height: 1.5em;
}
.demo-ta--num {
  font-variant-numeric: tabular-nums;
}
</style>
