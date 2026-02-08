module Api
  class ProcessController < ApplicationController
    include ActionController::Live
    skip_forgery_protection

    def create
      text = params[:text]

      if text.blank?
        response.headers["Content-Type"] = "application/json"
        response.stream.write({ error: "text is required" }.to_json)
        response.stream.close
        return
      end

      response.headers["Content-Type"] = "application/x-ndjson"

      ProcessUtterance.call_stream(text) do |token|
        response.stream.write({ text: token }.to_json + "\n")
      end

      response.stream.write({ done: true }.to_json + "\n")
    rescue => e
      Rails.logger.error("Process endpoint error: #{e.message}")
      response.stream.write({ error: "llm provider error" }.to_json + "\n")
    ensure
      response.stream.close
    end
  end
end
