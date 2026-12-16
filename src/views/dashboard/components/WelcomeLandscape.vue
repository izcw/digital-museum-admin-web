<template>
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 520 132"
    preserveAspectRatio="xMidYMax meet"
    fill="currentColor"
  >
    <circle cx="337" cy="53" r="39" fill="#ffbf68" opacity=".14" />
    <circle cx="337" cy="53" r="30" fill="#ffc16e" opacity=".68" />
    <path
      d="M0 120Q56 107 118 59Q137 43 164 67T235 89L297 82Q342 79 383 50Q394 42 410 55Q459 97 520 112V132H0Z"
      opacity=".08"
    />
    <path
      d="M0 129Q52 106 86 84Q99 75 120 87Q153 103 170 87L217 56L311 92Q353 104 416 74Q436 64 451 78Q479 103 520 114V132H0Z"
      opacity=".12"
    />
    <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.6">
      <path d="M134 48H185M151 42H175M380 65H442M395 59H420" opacity=".24" />
      <path
        d="M176 21Q182 20 186 26Q190 20 196 20M154 32Q159 31 161 35Q163 31 167 31M404 32Q409 32 412 36Q416 31 420 32"
        opacity=".56"
      />
    </g>
    <g opacity=".4">
      <path d="M57 126Q100 105 148 109L178 126H57ZM346 129Q371 104 399 103T484 129Z" />
      <g
        v-for="x in [126, 153, 370, 394]"
        :key="x"
        :transform="`translate(${x} ${x % 3 ? 10 : 2})`"
      >
        <path d="M0 74L-10 90H-5L-16 102H-8L-21 113H21L8 102H16L5 90H10Z" />
        <path d="M-2 108H2V120H-2Z" />
      </g>
    </g>
    <g transform="translate(260 0)" opacity=".8">
      <path d="M-55 45H55V81H-55Z" fill="var(--el-bg-color)" />
      <path d="M-52 45H52V71H-52Z" opacity=".28" />
      <path d="M-47 50H47V62H-47Z" opacity=".58" />
      <path
        d="M-40 51V61M-28 51V61M-16 51V61M16 51V61M28 51V61M40 51V61"
        stroke="var(--el-bg-color)"
        stroke-width="3"
      />
      <path
        d="M-51 21Q-46 25 -38 25H38Q46 25 51 21L49 28Q55 39 86 37L73 45H-73L-86 37Q-55 39 -49 28Z"
        opacity=".86"
      />
      <path d="M-78 42H78L67 48H-67Z" />
      <path d="M-47 29H47M-63 39H63" stroke="var(--el-bg-color)" opacity=".8" />
      <path d="M-84 75H84V114H-84Z" fill="var(--el-bg-color)" />
      <path d="M-81 78H81V112H-81Z" opacity=".24" />
      <path d="M-80 80H80V86H-80Z" opacity=".76" />
      <g v-for="x in [-72, -52, -32, 32, 52, 72]" :key="x" :transform="`translate(${x} 0)`">
        <rect x="-6" y="89" width="12" height="18" rx="1" opacity=".49" />
        <path d="M0 90V107M-6 98H6" stroke="var(--el-bg-color)" />
      </g>
      <path d="M-18 86H18V114H-18Z" opacity=".72" />
      <path d="M-9 89V113M0 89V113M9 89V113" stroke="var(--el-bg-color)" opacity=".7" />
      <path d="M-59 59H59Q80 74 118 66L104 76H-104L-118 66Q-80 74 -59 59Z" opacity=".87" />
      <path d="M-103 75H103L91 81H-91Z" />
      <path d="M-89 73H89M-54 62H54" stroke="var(--el-bg-color)" opacity=".84" />
      <rect x="-15" y="68" width="30" height="10" rx="2" fill="#ffcf8c" />
      <path d="M-92 113H92L109 123H-109Z" opacity=".44" />
      <path d="M-26 114H26L36 124H-36Z" fill="var(--el-bg-color)" />
      <path d="M-27 116H27M-30 119H30M-33 122H33" stroke="currentColor" opacity=".6" />
    </g>
    <path d="M0 132Q125 113 239 124T450 118L520 132Z" opacity=".19" />
  </svg>
</template>
