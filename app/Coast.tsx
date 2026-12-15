// The same headland marks all local tools. The boat sails only during a test.
export default function Coast() {
  return (
    <svg
      className="coast"
      viewBox="0 0 520 106"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
    >
      <rect width="520" height="106" fill="#e9f4f9" />
      <circle cx="460" cy="52" r="32" fill="#ffdc75" />
      <path
        fill="#bbd9e7"
        d="M0 80H263L305 72 335 78 374 68 411 76 464 69 520 73V106H0Z"
      />
      <path fill="#84bad8" d="M0 84H520V106H0Z" />
      <path
        stroke="#e9f4f9"
        d="M0 87h103m41 4h196m-257 8h90m210-4h97M12 95h26m179 5h79m51-13h56"
      />
      <g className="cutter">
        <path fill="#10355d" d="M318 84h31l-6 6h-20Z" />
        <path d="M335 82V56l-15 26Z" fill="#fffefa" />
        <path d="M337 64v18h10Z" fill="#124fbf" />
      </g>
      <path d="M383 88l21-8 9-6 38-2 17 6 26-9 26 3v21Z" fill="#255781" />
      <path fill="#113458" d="M405 86l43-8 24 6 24-11 24 4v20Z" />
      <path
        fill="#fffefa"
        stroke="#113458"
        strokeWidth="1.5"
        d="M424 76l5-38h12l5 38Z"
      />
      <path fill="#c54827" d="M427 51h16l1.3 10h-18.6Z" />
      <path
        d="M425 39h20m-16-2v-9h12v9m-6-14v-5"
        fill="#ffdc75"
        stroke="#113458"
        strokeWidth="2"
      />
      <path
        fill="#113458"
        d="M425 28l10-7 10 7Zm8 48v-9h4v9Zm40-2 9-24 9 24Zm15 3 12-36 12 36Z"
      />
      <path
        fill="none"
        stroke="#113458"
        strokeWidth="1.6"
        d="M366 33q4 0 7 4 2-5 8-6m-30 14q4 0 6 3 1-3 6-4"
      />
      <g className="broadcast" stroke="#124fbf" strokeWidth="1.6" fill="none">
        <path d="M422 26q-5 6 0 12m-5-17q-9 10 0 22m-6-26q-12 15 0 30" />
      </g>
    </svg>
  );
}
