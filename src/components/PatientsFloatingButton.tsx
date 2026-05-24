import { useNavigate } from 'react-router-dom'

export default function PatientsFloatingButton() {
  const navigate = useNavigate()

  return (
    <button
      type="button"
      className="patients-fab"
      onClick={() => navigate('/pacientes')}
      aria-label="Voltar para a lista de pacientes"
      title="Pacientes"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="patients-fab-icon">
        <path
          d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-3.3 0-6 2-6 4.5V20h12v-1.5C18 16 15.3 14 12 14Z"
          fill="currentColor"
        />
      </svg>
    </button>
  )
}
