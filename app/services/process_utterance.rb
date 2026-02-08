class ProcessUtterance
  SYSTEM_PROMPT_PATH = Rails.root.join("config", "system_prompt.md").freeze

  PROVIDERS = {
    "openai" => Llm::Openai
  }.freeze

  def self.call(text)
    new.call(text)
  end

  def call(text)
    provider.chat(system_prompt, text)
  end

  private

  def provider
    provider_name = ENV.fetch("LLM_PROVIDER", "openai")
    klass = PROVIDERS[provider_name]
    raise "Unknown LLM provider: #{provider_name}" unless klass

    klass.new
  end

  def system_prompt
    return nil unless SYSTEM_PROMPT_PATH.exist?

    SYSTEM_PROMPT_PATH.read.strip.presence
  rescue => e
    Rails.logger.warn("Failed to read system prompt: #{e.message}")
    nil
  end
end
