Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  namespace :api do
    post "process", to: "process#create"
  end

  get "mic_test", to: "pages#mic_test"

  root "pages#home"
end
