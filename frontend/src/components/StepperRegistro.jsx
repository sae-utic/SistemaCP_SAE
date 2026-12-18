import { Check } from 'lucide-react';

const STEPS = [
  {
    number: 1,
    title: 'Datos de Registro',
    description: 'Información personal y credenciales',
  },
  {
    number: 2,
    title: 'Datos de Facturación',
    description: 'Información fiscal para comprobantes',
  },
];

export default function StepperRegistro({ currentStep }) {
  return (
    <nav aria-label="Progreso del registro" className="w-full">
      <ol className="flex items-center justify-between gap-4">
        {STEPS.map((step, index) => {
          const isCompleted = currentStep > step.number;
          const isCurrent = currentStep === step.number;

          return (
            <li key={step.number} className="flex flex-1 items-center">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors ${
                    isCompleted
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : isCurrent
                        ? 'border-blue-700 bg-blue-700 text-white shadow-sm'
                        : 'border-slate-300 bg-white text-slate-500'
                  }`}
                >
                  {isCompleted ? <Check className="h-5 w-5" /> : step.number}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold ${
                      isCurrent
                        ? 'text-blue-800'
                        : isCompleted
                          ? 'text-emerald-700'
                          : 'text-slate-500'
                    }`}
                  >
                    Paso {step.number}: {step.title}
                  </p>
                  <p className="hidden text-xs text-slate-500 sm:block">{step.description}</p>
                </div>
              </div>

              {index < STEPS.length - 1 && (
                <div className="mx-4 hidden h-0.5 flex-1 bg-slate-200 sm:block">
                  <div
                    className={`h-full transition-all duration-300 ${
                      currentStep > 1 ? 'w-full bg-emerald-600' : 'w-0 bg-blue-700'
                    }`}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
