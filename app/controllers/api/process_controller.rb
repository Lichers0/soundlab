module Api
  class ProcessController < ApplicationController
    skip_forgery_protection

    def create
      text = params[:text]
      return render json: { error: "text is required" }, status: :unprocessable_entity if text.blank?

      result = ProcessUtterance.call(text)
      render json: { text: result }
    rescue => e
      Rails.logger.error("Process endpoint error: #{e.message}")
      render json: { error: "llm provider error" }, status: :bad_gateway
    end
  end
end
