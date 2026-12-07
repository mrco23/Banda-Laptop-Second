import Icon from './Icon.jsx'

export default function Logo({ inverse = false }) {
  return (
    <div className="logo">
      <span className={inverse ? 'logo-icon inverse' : 'logo-icon'}>
        <Icon name="laptop" size={23} />
      </span>
      <div>
        <strong className={inverse ? 'text-white' : ''}>Banda Laptop</strong>
        <small className={inverse ? 'text-slate-400' : ''}>SECOND</small>
      </div>
    </div>
  )
}
