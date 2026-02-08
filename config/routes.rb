Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  get "mic_test", to: "pages#mic_test"

  root "pages#home"
end
