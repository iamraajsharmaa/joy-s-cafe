import { useEffect, useState } from 'react';
import { Camera } from 'lucide-react';

interface DishVisualProps {
  imageUrl?: string;
  illustrationKey: string;
  name: string;
  vegType: 'veg' | 'egg' | 'non_veg';
}

export function DishVisual({ imageUrl, illustrationKey, name, vegType }: DishVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setImgLoaded(false);
  }, [imageUrl]);

  if (imageUrl && !imgFailed) {
    return (
      <div className="relative w-full aspect-[4/3] bg-[#F5E8D8] overflow-hidden rounded-t-2xl">
        {!imgLoaded && (
          <div className="absolute inset-0 bg-gradient-to-br from-[#F9EDE0] via-[#F4E3CE] to-[#EED7BC] animate-pulse" />
        )}
        <img
          src={imageUrl}
          alt={name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover object-center transition-all duration-500 ease-out group-hover:scale-[1.05] ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    );
  }

  return (
    <div className="relative w-full aspect-[4/3] bg-gradient-to-br from-[#FFF9F2] via-[#F9EDE0] to-[#F2DFCA] flex flex-col items-center justify-center overflow-hidden rounded-t-2xl border-b border-[#711B2B]/10">
      <div className="w-[76%] h-[76%] flex items-center justify-center transition-transform duration-500 ease-out group-hover:scale-[1.04]">
        <CulinarySvg illustrationKey={illustrationKey} vegType={vegType} name={name} />
      </div>
      <div className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/85 backdrop-blur-xs border border-[#711B2B]/15 text-[10px] font-medium text-[#711B2B]/80">
        <Camera className="w-3 h-3 shrink-0" />
        <span>Photo pending</span>
      </div>
    </div>
  );
}

function CulinarySvg({
  illustrationKey,
  vegType,
  name,
}: {
  illustrationKey: string;
  vegType: string;
  name: string;
}) {
  const key = illustrationKey || 'dish';

  // Dosa family
  if (key.startsWith('dosa')) {
    const isMasala = key === 'dosa_masala';
    const isPaneer = key === 'dosa_paneer';
    const isEgg = key === 'dosa_egg';
    return (
      <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
        <ellipse cx="110" cy="94" rx="88" ry="48" fill="#FFFFFF" stroke="#E2D3C1" strokeWidth="2.5" />
        <ellipse cx="110" cy="94" rx="76" ry="38" fill="#FAF4EC" />
        {/* Crisp golden rolled dosa */}
        <path
          d="M36 96 C48 64, 152 52, 178 78 C184 85, 174 106, 158 110 C122 118, 56 116, 36 96 Z"
          fill="#D99B43"
          stroke="#A66A1E"
          strokeWidth="2"
        />
        <path
          d="M46 93 C64 72, 146 62, 170 80"
          fill="none"
          stroke="#F4C77B"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {isMasala && <circle cx="152" cy="93" r="10" fill="#E6B23A" stroke="#C4831D" strokeWidth="1.5" />}
        {isPaneer && (
          <g fill="#FFFDF9" stroke="#D8C8B4" strokeWidth="1">
            <rect x="142" y="84" width="8" height="8" rx="1.5" />
            <rect x="153" y="88" width="8" height="8" rx="1.5" />
            <rect x="145" y="94" width="7" height="7" rx="1.5" />
          </g>
        )}
        {isEgg && (
          <g>
            <ellipse cx="112" cy="86" rx="22" ry="10" fill="#FFF2B2" />
            <circle cx="112" cy="86" r="5" fill="#F2992E" />
          </g>
        )}
        {/* Sambar & Chutney katoris */}
        <circle cx="72" cy="54" r="16" fill="#711B2B" />
        <circle cx="72" cy="54" r="12.5" fill="#C85328" />
        <circle cx="114" cy="48" r="14" fill="#711B2B" />
        <circle cx="114" cy="48" r="11" fill="#F8F4EA" />
        <circle cx="114" cy="48" r="2.2" fill="#2F4826" />
        <circle cx="150" cy="52" r="13" fill="#711B2B" />
        <circle cx="150" cy="52" r="10" fill="#D4573B" />
      </svg>
    );
  }

  // Appam / Uttapam / Idly / Upma
  if (key.startsWith('appam')) {
    return (
      <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
        <ellipse cx="110" cy="92" rx="86" ry="48" fill="#FFFFFF" stroke="#E2D3C1" strokeWidth="2.5" />
        <circle cx="82" cy="94" r="26" fill="#FDF8EE" stroke="#E3CFAF" strokeWidth="2.5" strokeDasharray="3 2" />
        <circle cx="82" cy="94" r="13" fill="#F4E7CF" />
        <circle cx="112" cy="104" r="24" fill="#FFFDF7" stroke="#E3CFAF" strokeWidth="2.5" strokeDasharray="3 2" />
        <circle cx="112" cy="104" r="12" fill="#F4E7CF" />
        <circle cx="146" cy="76" r="22" fill="#711B2B" />
        <circle cx="146" cy="76" r="18" fill={key === 'appam_egg' ? '#C44927' : '#D9822B'} />
        {key === 'appam_egg' ? (
          <ellipse cx="146" cy="76" rx="7" ry="9" fill="#FFFDF8" />
        ) : (
          <g fill="#557A46">
            <circle cx="140" cy="74" r="3.5" />
            <circle cx="152" cy="79" r="3" />
          </g>
        )}
      </svg>
    );
  }

  if (key === 'idly') {
    return (
      <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
        <ellipse cx="110" cy="90" rx="86" ry="48" fill="#FFFFFF" stroke="#E2D3C1" strokeWidth="2.5" />
        {[
          [74, 84],
          [104, 76],
          [88, 106],
          [118, 98],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <ellipse cx={cx} cy={cy + 3} rx="18" ry="13" fill="#E6DEC8" />
            <ellipse cx={cx} cy={cy} rx="18" ry="13" fill="#FFFDF8" stroke="#ECE3D0" strokeWidth="1" />
          </g>
        ))}
        <circle cx="152" cy="88" r="20" fill="#711B2B" />
        <circle cx="152" cy="88" r="16" fill="#C95628" />
        <circle cx="148" cy="56" r="13" fill="#711B2B" />
        <circle cx="148" cy="56" r="10" fill="#F8F4EA" />
      </svg>
    );
  }

  if (key === 'uttapam' || key === 'upma') {
    const isUpma = key === 'upma';
    return (
      <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
        <ellipse cx="110" cy="88" rx="84" ry="48" fill="#FFFFFF" stroke="#E2D3C1" strokeWidth="2.5" />
        <circle cx="105" cy="88" r={isUpma ? 36 : 42} fill={isUpma ? '#F2D388' : '#E7BA6E'} stroke="#C99242" strokeWidth="2" />
        <g>
          <circle cx="94" cy="78" r="4" fill="#D94B38" />
          <circle cx="116" cy="84" r="3.5" fill="#4E7C3B" />
          <circle cx="102" cy="98" r="4" fill="#F8EFE2" />
          <circle cx="118" cy="96" r="3" fill="#D94B38" />
          <circle cx="90" cy="92" r="2.5" fill="#4E7C3B" />
        </g>
        <circle cx="160" cy="64" r="15" fill="#711B2B" />
        <circle cx="160" cy="64" r="11.5" fill="#C95628" />
      </svg>
    );
  }

  // Parathas
  if (key === 'paratha') {
    return (
      <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
        <ellipse cx="110" cy="90" rx="86" ry="48" fill="#FFFFFF" stroke="#E2D3C1" strokeWidth="2.5" />
        <circle cx="104" cy="90" r="44" fill="#DDA151" stroke="#A66B22" strokeWidth="2" />
        <ellipse cx="92" cy="80" rx="10" ry="6" fill="#9E5E18" opacity="0.5" />
        <ellipse cx="118" cy="96" rx="12" ry="7" fill="#9E5E18" opacity="0.45" />
        <rect x="96" y="82" width="16" height="14" rx="2" fill="#FFF3AE" stroke="#E5C854" strokeWidth="1" />
        <circle cx="158" cy="68" r="16" fill="#711B2B" />
        <circle cx="158" cy="68" r="12.5" fill="#FAF6EE" />
      </svg>
    );
  }

  // Sandwiches
  if (key.startsWith('sandwich')) {
    return (
      <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
        <ellipse cx="102" cy="94" rx="76" ry="42" fill="#FFFFFF" stroke="#E2D3C1" strokeWidth="2.5" />
        <polygon points="56,104 106,60 144,104" fill="#E6B268" stroke="#A36924" strokeWidth="2" />
        <polygon points="62,102 106,66 138,102" fill="#639649" />
        <polygon points="68,100 106,70 132,100" fill="#F5C758" />
        <polygon points="64,96 108,54 146,96" fill="#F2C88B" stroke="#B67A34" strokeWidth="2" />
        {(key === 'sandwich_tea' || key === 'sandwich_coffee') && (
          <g>
            <circle cx="168" cy="74" r="22" fill="#FFFFFF" stroke="#D8C8B4" strokeWidth="2" />
            <circle cx="168" cy="74" r="16" fill={key === 'sandwich_coffee' ? '#6F4226' : '#B96D33'} />
            <path d="M188 70 C198 70, 198 82, 188 82" fill="none" stroke="#FFFFFF" strokeWidth="4" />
          </g>
        )}
      </svg>
    );
  }

  // Maggi & Pasta
  if (key === 'maggi' || key.startsWith('pasta')) {
    const isRed = key === 'pasta_red';
    const isWhite = key === 'pasta_white';
    return (
      <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
        <circle cx="110" cy="84" r="54" fill="#FFFFFF" stroke="#E2D3C1" strokeWidth="3" />
        <circle
          cx="110"
          cy="84"
          r="44"
          fill={isRed ? '#C9442D' : isWhite ? '#F7EEDB' : '#F3C754'}
        />
        {isRed || isWhite ? (
          <g stroke={isRed ? '#F7D27D' : '#E0B96B'} strokeWidth="6" strokeLinecap="round">
            <line x1="86" y1="74" x2="104" y2="66" />
            <line x1="112" y1="82" x2="132" y2="74" />
            <line x1="92" y1="96" x2="114" y2="90" />
            <line x1="110" y1="104" x2="130" y2="98" />
          </g>
        ) : (
          <g fill="none" stroke="#E09422" strokeWidth="3.5" strokeLinecap="round">
            <path d="M80 76 Q95 66 110 76 T140 76" />
            <path d="M78 88 Q96 78 112 88 T142 88" />
            <path d="M84 100 Q100 90 116 100 T136 100" />
          </g>
        )}
        <circle cx="96" cy="78" r="4" fill="#51833E" />
        <circle cx="124" cy="92" r="4" fill="#D94B38" />
      </svg>
    );
  }

  // Omelettes
  if (key.startsWith('omelette')) {
    return (
      <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
        <ellipse cx="100" cy="92" rx="76" ry="44" fill="#FFFFFF" stroke="#E2D3C1" strokeWidth="2.5" />
        <path d="M58 88 C62 60, 140 60, 144 90 C138 112, 64 112, 58 88 Z" fill="#F8CD54" stroke="#D99B26" strokeWidth="2" />
        <circle cx="90" cy="84" r="3.5" fill="#D94B38" />
        <circle cx="112" cy="88" r="3" fill="#4E7C3B" />
        <circle cx="168" cy="72" r="22" fill="#FFFFFF" stroke="#D8C8B4" strokeWidth="2" />
        <circle cx="168" cy="72" r="16" fill="#B96D33" />
      </svg>
    );
  }

  // Combo Meals (Thalis)
  if (key.startsWith('combo')) {
    const isPaneer = key.includes('paneer');
    const isEgg = key.includes('egg');
    return (
      <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
        <circle cx="110" cy="82" r="62" fill="#EDE4D8" stroke="#C7A36A" strokeWidth="3" />
        <circle cx="110" cy="82" r="56" fill="#FAF6F0" />
        {/* Main curry bowl */}
        <circle cx="84" cy="64" r="21" fill="#711B2B" />
        <circle
          cx="84"
          cy="64"
          r="17"
          fill={isPaneer ? '#D9642B' : isEgg ? '#C64D28' : '#E5AE3A'}
        />
        {isPaneer && (
          <g fill="#FFF7E6">
            <rect x="76" y="58" width="7" height="7" rx="1" />
            <rect x="86" y="63" width="7" height="7" rx="1" />
          </g>
        )}
        {isEgg && <ellipse cx="84" cy="64" rx="6" ry="8" fill="#FFFDF8" />}
        {/* Mint chutney & salad */}
        <circle cx="132" cy="54" r="13" fill="#711B2B" />
        <circle cx="132" cy="54" r="10" fill="#4F8A42" />
        <circle cx="144" cy="84" r="15" fill="#711B2B" />
        <circle cx="144" cy="84" r="12" fill="#A6CE78" />
        {/* Rotis / Rice */}
        <circle cx="96" cy="108" r="22" fill="#DFAA61" stroke="#B67930" strokeWidth="1.5" />
        <circle cx="102" cy="112" r="20" fill="#E8BA76" stroke="#B67930" strokeWidth="1.5" />
      </svg>
    );
  }

  // Rice & Biryani & Curd/Raita & Roti
  if (
    key.includes('rice') ||
    key.includes('biryani') ||
    key === 'pulao' ||
    key === 'curd_bowl' ||
    key === 'raita'
  ) {
    const isBiryani = key.includes('biryani');
    const isLemon = key === 'lemon_rice';
    const isCurd = key === 'curd_rice' || key === 'curd_bowl' || key === 'raita';
    const bowlFill = isBiryani
      ? '#E49B3E'
      : isLemon
        ? '#F4D04E'
        : isCurd
          ? '#FAF7F0'
          : '#F7F1E5';
    return (
      <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
        <circle cx="110" cy="84" r="52" fill="#711B2B" stroke="#C7A36A" strokeWidth="2.5" />
        <circle cx="110" cy="84" r="44" fill={bowlFill} />
        {isBiryani && (
          <g>
            <circle cx="96" cy="76" r="3" fill="#6F411E" />
            <circle cx="124" cy="88" r="3" fill="#4E7C3B" />
            <circle cx="108" cy="96" r="3.5" fill="#C94B2D" />
            {vegType === 'egg' && (
              <g>
                <ellipse cx="112" cy="76" rx="10" ry="7" fill="#FFFDF8" />
                <circle cx="112" cy="76" r="4" fill="#F2AE30" />
              </g>
            )}
          </g>
        )}
        {key === 'raita' && (
          <g>
            <circle cx="100" cy="76" r="3" fill="#4E7C3B" />
            <circle cx="118" cy="88" r="3" fill="#D94B38" />
            <circle cx="106" cy="96" r="2" fill="#711B2B" />
          </g>
        )}
        {(key === 'fried_rice' || key === 'egg_fried_rice' || key === 'pulao') && (
          <g>
            <circle cx="96" cy="78" r="3.5" fill="#E3652E" />
            <circle cx="118" cy="74" r="3.5" fill="#4E7C3B" />
            <circle cx="106" cy="94" r="3.5" fill="#F2C744" />
            <circle cx="126" cy="92" r="3" fill="#4E7C3B" />
          </g>
        )}
      </svg>
    );
  }

  if (key === 'roti') {
    return (
      <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
        <ellipse cx="110" cy="88" rx="78" ry="44" fill="#FFFFFF" stroke="#E2D3C1" strokeWidth="2.5" />
        <circle cx="110" cy="88" r="38" fill="#E4B069" stroke="#B67B34" strokeWidth="2" />
        <ellipse cx="100" cy="80" rx="8" ry="5" fill="#9E5E18" opacity="0.45" />
        <ellipse cx="122" cy="96" rx="9" ry="5" fill="#9E5E18" opacity="0.4" />
        <circle cx="110" cy="88" r="10" fill="#FFF3A8" opacity="0.7" />
      </svg>
    );
  }

  // Beverages
  if (key === 'filter_coffee' || key === 'tea_coffee' || key === 'tea_toast') {
    const isFilter = key === 'filter_coffee';
    return (
      <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
        <circle cx="110" cy="92" r="46" fill={isFilter ? '#D4A84E' : '#FFFFFF'} stroke="#C7A36A" strokeWidth="2.5" />
        <circle cx="110" cy="92" r="32" fill={isFilter ? '#B88930' : '#F6EEE4'} />
        <circle cx="110" cy="92" r="24" fill={isFilter ? '#6E3E22' : '#A9612D'} />
        <circle cx="104" cy="86" r="8" fill="#FFF6E8" opacity="0.35" />
        {key === 'tea_toast' && (
          <rect x="136" y="84" width="38" height="32" rx="4" fill="#DFAA61" stroke="#A66B22" strokeWidth="2" />
        )}
      </svg>
    );
  }

  // Cold Beverages & Shakes & Juices
  const drinkColors: Record<string, string> = {
    cold_coffee: '#8D5B3E',
    ice_tea: '#C96D28',
    mojito: '#CBE8C8',
    fruit_punch: '#E85A5A',
    buttermilk: '#F6F1E2',
    lassi: '#FFFBF0',
    soft_drink: '#4D221D',
    lime_water: '#EEF6D8',
    lime_soda: '#E8F7DC',
    mineral_water: '#DCEFF7',
    banana_shake: '#F7E39C',
    carrot_juice: '#B3243B',
  };
  const drinkFill = drinkColors[key] || '#C7A36A';

  return (
    <svg viewBox="0 0 220 160" className="w-full h-full" aria-label={name} role="img">
      <ellipse cx="110" cy="134" rx="44" ry="10" fill="#E6D5C3" opacity="0.6" />
      <path d="M84 36 L136 36 L128 130 L92 130 Z" fill="#FFFFFF" stroke="#D5C5B3" strokeWidth="2.5" />
      <path d="M87 54 L133 54 L126 126 L94 126 Z" fill={drinkFill} />
      <line x1="118" y1="22" x2="108" y2="96" stroke="#711B2B" strokeWidth="4" strokeLinecap="round" />
      <circle cx="132" cy="40" r="10" fill="#8CC152" stroke="#5E8C31" strokeWidth="1.5" />
    </svg>
  );
}
